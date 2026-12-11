import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ArrayUnique, IsArray, IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";
import { RoleName } from "../../generated/prisma/client";
import { Roles } from "../../common/decorators/roles.decorator";
import { AssignmentsService } from "./assignments.service";

class GroupWriteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

class GroupMembersDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID("4", { each: true })
  userIds!: string[];
}

@ApiTags("assignment-groups")
@ApiBearerAuth()
@Controller("assignment-groups")
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get()
  list() {
    return this.assignments.listGroups();
  }

  @Post()
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  create(@Body() dto: GroupWriteDto) {
    return this.assignments.createGroup(dto);
  }

  @Patch(":id")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: GroupWriteDto) {
    return this.assignments.updateGroup(id, dto);
  }

  @Put(":id/members")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  members(@Param("id", ParseUUIDPipe) id: string, @Body() dto: GroupMembersDto) {
    return this.assignments.setMembers(id, dto.userIds);
  }

  @Delete(":id")
  @Roles(RoleName.ITSM_ADMINISTRATOR)
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.assignments.removeGroup(id);
  }
}
