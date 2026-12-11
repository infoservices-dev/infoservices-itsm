import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Impact, Prisma, Urgency } from "../../generated/prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { resolvePriority } from "../incidents/domain/incident-rules";

type Db = Prisma.TransactionClient | PrismaService;

@Injectable()
export class ConfigurationService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(includeInactive = false) {
    const data = await this.prisma.incidentCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { name: "asc" },
    });
    return { data };
  }

  async createCategory(input: { name: string; parentId?: string | null }) {
    const name = input.name.trim();
    const parentId = input.parentId ?? null;
    if (!name) throw new BadRequestException("Enter a name.");
    await this.assertCategoryParent(parentId, true);
    await this.assertUniqueCategoryName(name, parentId);
    const data = await this.prisma.incidentCategory.create({ data: { name, parentId } });
    return { data };
  }

  async updateCategory(id: string, input: { name?: string; parentId?: string | null; isActive?: boolean }) {
    const current = await this.prisma.incidentCategory.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Category was not found.");
    const name = input.name?.trim() ?? current.name;
    if (!name) throw new BadRequestException("Enter a name.");
    const parentId = input.parentId === undefined ? current.parentId : input.parentId;
    if (parentId === id) throw new BadRequestException("A category cannot be its own parent.");
    const childCount = await this.prisma.incidentCategory.count({ where: { parentId: id } });
    if (parentId && childCount > 0) throw new BadRequestException("Move the subcategories before placing this category under another one.");
    const parentChanged = parentId !== current.parentId;
    const activating = input.isActive === true && !current.isActive;
    await this.assertCategoryParent(parentId, parentChanged || activating);
    if (activating && parentId) {
      const parent = await this.prisma.incidentCategory.findUnique({ where: { id: parentId } });
      if (parent && !parent.isActive) throw new BadRequestException("Activate the category before activating this subcategory.");
    }
    await this.assertUniqueCategoryName(name, parentId, id);
    return this.prisma.$transaction(async (tx) => {
      const data = await tx.incidentCategory.update({
        where: { id },
        data: { name, parentId, ...(input.isActive === undefined ? {} : { isActive: input.isActive }) },
      });
      if (input.isActive === false) {
        await tx.incidentCategory.updateMany({ where: { parentId: id }, data: { isActive: false } });
      }
      return { data };
    });
  }

  private async assertCategoryParent(parentId: string | null, requireActive: boolean) {
    if (!parentId) return;
    const parent = await this.prisma.incidentCategory.findUnique({ where: { id: parentId } });
    if (!parent || parent.parentId) throw new BadRequestException("Choose a category for this subcategory.");
    if (requireActive && !parent.isActive) throw new BadRequestException("That category is inactive.");
  }

  private async assertUniqueCategoryName(name: string, parentId: string | null, ignoreId?: string) {
    const existing = await this.prisma.incidentCategory.findFirst({
      where: {
        parentId,
        name: { equals: name, mode: "insensitive" },
        ...(ignoreId ? { NOT: { id: ignoreId } } : {}),
      },
    });
    if (existing) throw new BadRequestException(parentId ? "That subcategory already exists." : "That category already exists.");
  }

  async configurationItems(search?: string) {
    const data = await this.prisma.configurationItem.findMany({
      where: {
        isActive: true,
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
      },
      orderBy: { name: "asc" },
    });
    return { data };
  }

  async businessServices() {
    const data = await this.prisma.businessService.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
    return { data };
  }

  async resolutionCodes() {
    const data = await this.prisma.resolutionCode.findMany({ where: { isActive: true }, orderBy: { label: "asc" } });
    return { data };
  }

  async priorityMatrix() {
    const data = await this.prisma.priorityMatrix.findMany({ where: { isActive: true }, orderBy: [{ impact: "asc" }, { urgency: "asc" }] });
    return { data };
  }

  async statusTransitions() {
    const data = await this.prisma.statusTransition.findMany({ where: { isActive: true }, orderBy: [{ fromStatus: "asc" }, { toStatus: "asc" }] });
    return { data };
  }

  async settings() {
    const rows = await this.prisma.appSetting.findMany({ orderBy: { key: "asc" } });
    return { data: Object.fromEntries(rows.map((row) => [row.key, row.value])) };
  }

  async resolve(impact: Impact, urgency: Urgency) {
    const priority = await this.calculatePriority(this.prisma, impact, urgency);
    const rule = await this.prisma.priorityMatrix.findUnique({ where: { impact_urgency: { impact, urgency } } });
    return {
      data: {
        impact,
        urgency,
        priority,
        explanation: `Impact ${impact} and urgency ${urgency} map to ${priority} in the active priority matrix.`,
        ruleId: rule?.id ?? null,
      },
    };
  }

  async calculatePriority(db: Db, impact: Impact, urgency: Urgency) {
    const rules = await db.priorityMatrix.findMany();
    const priority = resolvePriority(rules, impact, urgency);
    if (!priority) {
      throw new BadRequestException("No active priority matrix row matches this impact and urgency.");
    }
    return priority;
  }

  async assertReferences(
    db: Db,
    input: {
      categoryId?: string | null;
      subcategoryId?: string | null;
      callerId?: string | null;
      requestedForId?: string | null;
      configurationItemId?: string | null;
      businessServiceId?: string | null;
      resolutionCode?: string | null;
    },
  ): Promise<void> {
    if (input.categoryId) {
      const category = await db.incidentCategory.findFirst({ where: { id: input.categoryId, isActive: true, parentId: null } });
      if (!category) throw new BadRequestException("Category is not available.");
    }
    if (input.subcategoryId) {
      const subcategory = await db.incidentCategory.findFirst({ where: { id: input.subcategoryId, isActive: true } });
      if (!subcategory || !subcategory.parentId || subcategory.parentId !== input.categoryId) {
        throw new BadRequestException("Subcategory does not belong to the selected category.");
      }
    }
    if (input.callerId) {
      const caller = await db.user.findFirst({ where: { id: input.callerId, isActive: true } });
      if (!caller) throw new BadRequestException("Caller is not available.");
    }
    if (input.requestedForId) {
      const requestedFor = await db.user.findFirst({ where: { id: input.requestedForId, isActive: true } });
      if (!requestedFor) throw new BadRequestException("Requested for user is not available.");
    }
    if (input.configurationItemId) {
      const item = await db.configurationItem.findFirst({ where: { id: input.configurationItemId, isActive: true } });
      if (!item) throw new BadRequestException("Configuration item is not available.");
    }
    if (input.businessServiceId) {
      const service = await db.businessService.findFirst({ where: { id: input.businessServiceId, isActive: true } });
      if (!service) throw new BadRequestException("Business service is not available.");
    }
    if (input.resolutionCode) {
      const code = await db.resolutionCode.findFirst({ where: { code: input.resolutionCode, isActive: true } });
      if (!code) throw new BadRequestException("Resolution code is not available.");
    }
  }
}
