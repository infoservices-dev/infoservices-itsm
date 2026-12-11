import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { RoleName } from "../../generated/prisma/client";
import { AuthenticatedUser } from "../../common/auth/authenticated-user";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { UsersService } from "./users.service";

class UserWriteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;

  @IsEmail()
  @MaxLength(200)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  employeeId!: string;

  @IsIn(["Admin", "User"])
  accessRole!: "Admin" | "User";

  @IsIn(["Active", "Inactive"])
  status!: "Active" | "Inactive";

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password?: string;
}

class UserQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  includeInactive?: boolean;

  @IsOptional()
  @IsIn(["Active", "Inactive"])
  status?: "Active" | "Inactive";

  @IsOptional()
  @IsIn(["Admin", "User"])
  accessRole?: "Admin" | "User";

  @IsOptional()
  @IsIn(["name", "employeeId", "role"])
  sort?: "name" | "employeeId" | "role";

  @IsOptional()
  @IsIn(["asc", "desc"])
  direction?: "asc" | "desc";
}

@ApiTags("users")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: UserQueryDto) {
    return this.users.list(query);
  }

  @Post()
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  create(@Body() dto: UserWriteDto) {
    return this.users.create(dto);
  }

  @Patch(":id")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UserWriteDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.users.update(id, dto, actor.id);
  }

  @Delete(":id")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  remove(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.users.remove(id, actor.id);
  }
}
