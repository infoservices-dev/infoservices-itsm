import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";

export interface GroupWrite {
  name: string;
  description?: string;
}

type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listGroups() {
    const data = await this.prisma.assignmentGroup.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { members: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true, isActive: true } } } } },
    });
    return {
      data: data.map((group) => ({
        id: group.id,
        name: group.name,
        description: group.description,
        isActive: group.isActive,
        members: group.members
          .filter((member) => member.user.isActive)
          .map((member) => ({
            id: member.user.id,
            name: `${member.user.firstName} ${member.user.lastName}`,
            email: member.user.email,
          })),
      })),
    };
  }

  async createGroup(input: GroupWrite) {
    try {
      const group = await this.prisma.assignmentGroup.create({
        data: { name: input.name.trim(), description: input.description?.trim() || null },
      });
      return { data: { id: group.id, name: group.name, description: group.description, isActive: group.isActive, members: [] } };
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async updateGroup(id: string, input: GroupWrite) {
    const existing = await this.prisma.assignmentGroup.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException("Assignment group was not found.");
    try {
      await this.prisma.assignmentGroup.update({
        where: { id },
        data: { name: input.name.trim(), description: input.description?.trim() || null },
      });
      return this.one(id);
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async setMembers(id: string, userIds: string[]) {
    const existing = await this.prisma.assignmentGroup.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException("Assignment group was not found.");
    const users = await this.prisma.user.findMany({ where: { id: { in: userIds }, isActive: true }, select: { id: true } });
    if (users.length !== userIds.length) throw new BadRequestException("One or more users are not available.");
    await this.prisma.$transaction([
      this.prisma.groupMember.deleteMany({ where: { groupId: id } }),
      this.prisma.groupMember.createMany({ data: userIds.map((userId) => ({ groupId: id, userId })) }),
    ]);
    return this.one(id);
  }

  async removeGroup(id: string) {
    const existing = await this.prisma.assignmentGroup.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException("Assignment group was not found.");
    try {
      await this.prisma.assignmentGroup.delete({ where: { id } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || (error.code !== "P2003" && error.code !== "P2014")) throw error;
      await this.prisma.assignmentGroup.update({ where: { id }, data: { isActive: false } });
    }
    return { data: { id } };
  }

  private async one(id: string) {
    const group = await this.prisma.assignmentGroup.findUniqueOrThrow({
      where: { id },
      include: { members: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true, isActive: true } } } } },
    });
    return {
      data: {
        id: group.id,
        name: group.name,
        description: group.description,
        isActive: group.isActive,
        members: group.members
          .filter((member) => member.user.isActive)
          .map((member) => ({
            id: member.user.id,
            name: `${member.user.firstName} ${member.user.lastName}`,
            email: member.user.email,
          })),
      },
    };
  }

  private rethrowUnique(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictException("An assignment group with that name already exists.");
    }
    throw error;
  }

  async assertAssignment(db: Db, groupId: string | null, userId: string | null): Promise<void> {
    if (userId && !groupId) {
      throw new BadRequestException("Select an assignment group before assigning a user.");
    }
    if (groupId) {
      const group = await db.assignmentGroup.findFirst({ where: { id: groupId, isActive: true } });
      if (!group) throw new BadRequestException("Assignment group is not available.");
    }
    if (userId && groupId) {
      const member = await db.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } } });
      if (!member) throw new BadRequestException("Assigned user must belong to the selected assignment group.");
      const assignee = await db.user.findFirst({ where: { id: userId, isActive: true } });
      if (!assignee) throw new BadRequestException("Assigned user is not active.");
    }
  }
}
