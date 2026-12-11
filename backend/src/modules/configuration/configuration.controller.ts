import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from "class-validator";
import { Impact, RoleName, Urgency } from "../../generated/prisma/client";
import { Roles } from "../../common/decorators/roles.decorator";
import { ConfigurationService } from "./configuration.service";

class PriorityQueryDto {
  @IsEnum(Impact)
  impact!: Impact;

  @IsEnum(Urgency)
  urgency!: Urgency;
}

class SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

class CategoryQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  includeInactive?: boolean;
}

class CategoryWriteDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @Transform(({ value }) => (value === "" ? null : value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID()
  parentId?: string | null;
}

class CategoryUpdateDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => (value === "" ? null : value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID()
  parentId?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@ApiTags("configuration")
@ApiBearerAuth()
@Controller()
export class ConfigurationController {
  constructor(private readonly configuration: ConfigurationService) {}

  @Get("categories")
  categories(@Query() query: CategoryQueryDto) {
    return this.configuration.categories(query.includeInactive);
  }

  @Post("categories")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  createCategory(@Body() dto: CategoryWriteDto) {
    return this.configuration.createCategory(dto);
  }

  @Patch("categories/:id")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  updateCategory(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CategoryUpdateDto) {
    return this.configuration.updateCategory(id, dto);
  }

  @Get("configuration-items")
  configurationItems(@Query() query: SearchQueryDto) {
    return this.configuration.configurationItems(query.search);
  }

  @Get("business-services")
  businessServices() {
    return this.configuration.businessServices();
  }

  @Get("configuration/resolution-codes")
  resolutionCodes() {
    return this.configuration.resolutionCodes();
  }

  @Get("configuration/priority-matrix")
  priorityMatrix() {
    return this.configuration.priorityMatrix();
  }

  @Get("configuration/priority")
  priority(@Query() query: PriorityQueryDto) {
    return this.configuration.resolve(query.impact, query.urgency);
  }

  @Get("configuration/status-transitions")
  statusTransitions() {
    return this.configuration.statusTransitions();
  }

  @Get("configuration/settings")
  settings() {
    return this.configuration.settings();
  }
}
