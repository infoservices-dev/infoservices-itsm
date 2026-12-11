import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import bcrypt from "bcryptjs";
import { Prisma, RoleName } from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { paginationMeta } from "../../common/pagination";
import { AuthenticatedUser } from "../../common/auth/authenticated-user";
import { presentUser } from "./user.presenter";

export interface UserWrite {
  firstName: string;
  lastName: string;
  email: string;
  employeeId: string;
  accessRole: "Admin" | "User";
  status: "Active" | "Inactive";
  password?: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAuthUser(id: string): Promise<AuthenticatedUser | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, isActive: true },
      include: {
        roles: { include: { role: true } },
        memberships: true,
      },
    });
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      employeeId: user.employeeId,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: user.roles.map((entry) => entry.role.name),
      groupIds: user.memberships.map((entry) => entry.groupId),
    };
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { roles: { include: { role: true } }, memberships: true },
    });
  }

  async list(query: { search?: string; page?: number; pageSize?: number; includeInactive?: boolean; status?: "Active" | "Inactive"; accessRole?: "Admin" | "User"; sort?: "name" | "employeeId" | "role"; direction?: "asc" | "desc" } = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const direction = query.direction === "desc" ? "desc" : "asc";
    const sort = query.sort ?? "name";
    const tokens = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];
    const active = query.status === "Active" ? true : query.status === "Inactive" ? false : query.includeInactive ? undefined : true;
    const where: Prisma.UserWhereInput = {
      ...(active === undefined ? {} : { isActive: active }),
      ...(query.accessRole === "Admin" ? { roles: { some: { role: { name: RoleName.ITSM_ADMINISTRATOR } } } } : {}),
      ...(query.accessRole === "User" ? { roles: { none: { role: { name: RoleName.ITSM_ADMINISTRATOR } } } } : {}),
      ...(tokens.length > 0 ? { AND: tokens.map((token) => this.tokenFilter(token)) } : {}),
    };
    const include = { roles: { include: { role: true } } } as const;
    if (sort === "role") {
      const rows = await this.prisma.user.findMany({ where, include });
      rows.sort((left, right) => {
        const compared = this.accessLabel(left).localeCompare(this.accessLabel(right)) || left.lastName.localeCompare(right.lastName) || left.firstName.localeCompare(right.firstName);
        return direction === "desc" ? -compared : compared;
      });
      return { data: rows.slice((page - 1) * pageSize, page * pageSize).map(presentUser), pagination: paginationMeta(page, pageSize, rows.length) };
    }
    const orderBy: Prisma.UserOrderByWithRelationInput[] = sort === "employeeId"
      ? [{ employeeId: direction }, { lastName: "asc" }, { firstName: "asc" }]
      : [{ firstName: direction }, { lastName: direction }];
    const [totalRecords, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, include, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { data: rows.map(presentUser), pagination: paginationMeta(page, pageSize, totalRecords) };
  }

  async create(input: UserWrite) {
    if (!input.password) throw new BadRequestException("Password is required.");
    const passwordHash = await bcrypt.hash(input.password, 10);
    try {
      const user = await this.prisma.user.create({
        data: {
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: input.email.trim().toLowerCase(),
          employeeId: input.employeeId.trim(),
          passwordHash,
          isActive: input.status === "Active",
          roles: { create: [{ roleId: await this.roleId(this.roleFor(input.accessRole)) }] },
        },
        include: { roles: { include: { role: true } } },
      });
      return { data: presentUser(user) };
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async update(id: string, input: UserWrite, actorId: string) {
    const existing = await this.prisma.user.findFirst({ where: { id }, include: { roles: { include: { role: true } } } });
    if (!existing) throw new NotFoundException("User was not found.");
    const wasAdmin = existing.roles.some((entry) => entry.role.name === RoleName.ITSM_ADMINISTRATOR);
    if (wasAdmin && input.accessRole === "User") await this.assertAnotherAdmin(id);
    if (id === actorId && input.accessRole === "User") {
      throw new BadRequestException("You cannot remove your own Admin access.");
    }
    if (input.status === "Inactive" && (id === actorId || wasAdmin)) {
      if (id === actorId) throw new BadRequestException("You cannot deactivate your own account.");
      await this.assertAnotherAdmin(id);
    }
    const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data: {
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            email: input.email.trim().toLowerCase(),
            employeeId: input.employeeId.trim(),
            isActive: input.status === "Active",
            ...(passwordHash ? { passwordHash } : {}),
          },
          include: { roles: { include: { role: true } } },
        });
        await this.applyAccessRole(tx, id, input.accessRole, updated.roles.length);
        return tx.user.findUniqueOrThrow({ where: { id }, include: { roles: { include: { role: true } } } });
      });
      return { data: presentUser(user) };
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException("You cannot delete your own account.");
    const existing = await this.prisma.user.findFirst({ where: { id, isActive: true }, include: { roles: { include: { role: true } } } });
    if (!existing) throw new NotFoundException("User was not found.");
    if (existing.roles.some((entry) => entry.role.name === RoleName.ITSM_ADMINISTRATOR)) {
      await this.assertAnotherAdmin(id);
    }
    await this.prisma.user.update({ where: { id }, data: { isActive: false } });
    return { data: { id } };
  }

  private tokenFilter(token: string): Prisma.UserWhereInput {
    const normalized = token.toLowerCase();
    const matches: Prisma.UserWhereInput[] = [
      { firstName: { contains: token, mode: "insensitive" } },
      { lastName: { contains: token, mode: "insensitive" } },
      { email: { contains: token, mode: "insensitive" } },
      { employeeId: { contains: token, mode: "insensitive" } },
    ];
    if (normalized === "admin") matches.push({ roles: { some: { role: { name: RoleName.ITSM_ADMINISTRATOR } } } });
    if (normalized === "user") matches.push({ roles: { none: { role: { name: RoleName.ITSM_ADMINISTRATOR } } } });
    if (normalized === "active") matches.push({ isActive: true });
    if (normalized === "inactive") matches.push({ isActive: false });
    return { OR: matches };
  }

  private accessLabel(user: { roles: { role: { name: RoleName } }[] }) {
    return user.roles.some((entry) => entry.role.name === RoleName.ITSM_ADMINISTRATOR) ? "Admin" : "User";
  }

  private roleFor(accessRole: "Admin" | "User"): RoleName {
    return accessRole === "Admin" ? RoleName.ITSM_ADMINISTRATOR : RoleName.SUPPORT_AGENT;
  }

  private async roleId(name: RoleName): Promise<string> {
    const role = await this.prisma.role.findUnique({ where: { name } });
    if (!role) throw new BadRequestException("The selected role is not configured.");
    return role.id;
  }

  private async applyAccessRole(tx: Prisma.TransactionClient, userId: string, accessRole: "Admin" | "User", currentRoleCount: number) {
    const admin = await tx.role.findUniqueOrThrow({ where: { name: RoleName.ITSM_ADMINISTRATOR } });
    if (accessRole === "Admin") {
      await tx.userRole.upsert({
        where: { userId_roleId: { userId, roleId: admin.id } },
        create: { userId, roleId: admin.id },
        update: {},
      });
      return;
    }
    await tx.userRole.deleteMany({ where: { userId, roleId: admin.id } });
    const remaining = await tx.userRole.count({ where: { userId } });
    if (remaining === 0 && currentRoleCount >= 0) {
      const agent = await tx.role.findUniqueOrThrow({ where: { name: RoleName.SUPPORT_AGENT } });
      await tx.userRole.create({ data: { userId, roleId: agent.id } });
    }
  }

  private async assertAnotherAdmin(excludingUserId: string) {
    const others = await this.prisma.user.count({
      where: {
        isActive: true,
        id: { not: excludingUserId },
        roles: { some: { role: { name: RoleName.ITSM_ADMINISTRATOR } } },
      },
    });
    if (others === 0) throw new BadRequestException("At least one Admin must remain.");
  }

  private rethrowUnique(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictException("A user with that email or employee ID already exists.");
    }
    throw error;
  }
}
