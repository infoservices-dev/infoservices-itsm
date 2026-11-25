import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { RoleName } from "../../generated/prisma/client";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { AuthenticatedUser } from "../../common/auth/authenticated-user";
import {
  BridgeDto,
  CommanderDto,
  CommunicationDto,
  CreateMajorIncidentDto,
  DecisionDto,
  InvestigationDto,
  MajorIncidentQueryDto,
  NoteDto,
  PirDto,
  RelatedIncidentDto,
  ReopenDto,
  ResolveDto,
  StateDto,
  TaskDto,
  TeamMemberDto,
  UpdateMajorIncidentDto,
  UpdateTaskDto,
  VersionDto,
} from "./major-incident.dto";
import { MajorIncidentsService } from "./major-incidents.service";

const readers = [
  RoleName.ITSM_ADMINISTRATOR,
  RoleName.MAJOR_INCIDENT_MANAGER,
  RoleName.INCIDENT_MANAGER,
  RoleName.INCIDENT_COMMANDER,
  RoleName.TECHNICAL_LEAD,
  RoleName.SUPPORT_ENGINEER,
  RoleName.SUPPORT_AGENT,
  RoleName.COMMUNICATIONS_COORDINATOR,
  RoleName.BUSINESS_STAKEHOLDER,
  RoleName.PIR_REVIEWER,
  RoleName.READ_ONLY,
  RoleName.REQUESTER,
  RoleName.CHANGE_MANAGER,
  RoleName.CHANGE_REQUESTER,
  RoleName.CHANGE_OWNER,
  RoleName.TECHNICAL_APPROVER,
  RoleName.BUSINESS_APPROVER,
  RoleName.CAB_MEMBER,
  RoleName.IMPLEMENTATION_LEAD,
  RoleName.CHANGE_AUDITOR,
];

@ApiTags("major-incidents")
@ApiBearerAuth()
@Roles(...readers)
@Controller("major-incidents")
export class MajorIncidentsController {
  constructor(private readonly majorIncidents: MajorIncidentsService) {}

  @Get("summary")
  summary() {
    return this.majorIncidents.summary();
  }

  @Get("active")
  active() {
    return this.majorIncidents.active();
  }

  @Get("correlations")
  correlations(@Query("id") id?: string) {
    return this.majorIncidents.correlations(id);
  }

  @Get("templates")
  templates() {
    return this.majorIncidents.templates();
  }

  @Get("reports")
  reports() {
    return this.majorIncidents.reports();
  }

  @Get("export")
  @Header("Content-Type", "text/csv")
  async export(@Query() query: MajorIncidentQueryDto, @CurrentUser() user: AuthenticatedUser, @Res({ passthrough: false }) response: Response) {
    response.setHeader("Content-Disposition", "attachment; filename=major-incidents.csv");
    response.send(await this.majorIncidents.export(query, user));
  }

  @Post("outbox/retry")
  retry(@CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.retryOutbox(user);
  }

  @Get()
  list(@Query() query: MajorIncidentQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.list(query, user);
  }

  @Post()
  create(@Body() dto: CreateMajorIncidentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.create(dto, user);
  }

  @Get(":id/team-members")
  team(@Param("id", ParseUUIDPipe) id: string) {
    return this.majorIncidents.team(id);
  }

  @Post(":id/team-members")
  addTeam(@Param("id", ParseUUIDPipe) id: string, @Body() dto: TeamMemberDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addTeamMember(id, dto, user);
  }

  @Delete(":id/team-members/:memberId")
  removeTeam(@Param("id", ParseUUIDPipe) id: string, @Param("memberId", ParseUUIDPipe) memberId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.removeTeamMember(id, memberId, user);
  }

  @Post(":id/related-incidents")
  addRelated(@Param("id", ParseUUIDPipe) id: string, @Body() dto: RelatedIncidentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addRelated(id, dto, user);
  }

  @Delete(":id/related-incidents/:incidentId")
  removeRelated(@Param("id", ParseUUIDPipe) id: string, @Param("incidentId", ParseUUIDPipe) incidentId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.removeRelated(id, incidentId, user);
  }

  @Get(":id/tasks")
  tasks(@Param("id", ParseUUIDPipe) id: string) {
    return this.majorIncidents.tasks(id);
  }

  @Post(":id/tasks")
  addTask(@Param("id", ParseUUIDPipe) id: string, @Body() dto: TaskDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addTask(id, dto, user);
  }

  @Patch(":id/tasks/:taskId")
  updateTask(@Param("id", ParseUUIDPipe) id: string, @Param("taskId", ParseUUIDPipe) taskId: string, @Body() dto: UpdateTaskDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.updateTask(id, taskId, dto, user);
  }

  @Get(":id/notes")
  notes(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.notes(id, user);
  }

  @Post(":id/notes")
  addNote(@Param("id", ParseUUIDPipe) id: string, @Body() dto: NoteDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addNote(id, dto, user);
  }

  @Get(":id/communications")
  communications(@Param("id", ParseUUIDPipe) id: string) {
    return this.majorIncidents.communications(id);
  }

  @Post(":id/communications")
  addCommunication(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CommunicationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addCommunication(id, dto, user);
  }

  @Post(":id/investigations")
  addInvestigation(@Param("id", ParseUUIDPipe) id: string, @Body() dto: InvestigationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addInvestigation(id, dto, user);
  }

  @Post(":id/decisions")
  addDecision(@Param("id", ParseUUIDPipe) id: string, @Body() dto: DecisionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addDecision(id, dto, user);
  }

  @Post(":id/bridge")
  addBridge(@Param("id", ParseUUIDPipe) id: string, @Body() dto: BridgeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.addBridge(id, dto, user);
  }

  @Post(":id/acknowledge")
  acknowledge(@Param("id", ParseUUIDPipe) id: string, @Body() dto: VersionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.acknowledge(id, dto.version, user);
  }

  @Post(":id/assign-commander")
  assignCommander(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CommanderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.assignCommander(id, dto, user);
  }

  @Post(":id/resolve")
  resolve(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ResolveDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.resolve(id, dto, user);
  }

  @Post(":id/reopen")
  reopen(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ReopenDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.reopen(id, dto, user);
  }

  @Post(":id/pir")
  pir(@Param("id", ParseUUIDPipe) id: string, @Body() dto: PirDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.savePir(id, dto, user);
  }

  @Get(":id/history")
  history(@Param("id", ParseUUIDPipe) id: string) {
    return this.majorIncidents.history(id);
  }

  @Post(":id/attachments")
  @UseInterceptors(FileInterceptor("file"))
  upload(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!file) throw new BadRequestException("A file is required.");
    return this.majorIncidents.upload(id, file, user);
  }

  @Get(":id/attachments/:attachmentId")
  async download(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("attachmentId", ParseUUIDPipe) attachmentId: string,
    @Res({ passthrough: false }) response: Response,
  ) {
    const { row, stream } = await this.majorIncidents.openAttachment(id, attachmentId);
    response.setHeader("Content-Type", row.contentType);
    response.setHeader("Content-Disposition", `attachment; filename="${row.fileName.replaceAll("\"", "")}"`);
    stream.pipe(response);
  }

  @Get(":id")
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.majorIncidents.get(id);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateMajorIncidentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.update(id, dto, user);
  }

  @Patch(":id/state")
  state(@Param("id", ParseUUIDPipe) id: string, @Body() dto: StateDto, @CurrentUser() user: AuthenticatedUser) {
    return this.majorIncidents.changeState(id, dto, user);
  }
}
