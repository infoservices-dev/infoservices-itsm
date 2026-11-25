import { Module } from "@nestjs/common";
import { StorageService } from "../attachments/storage.service";
import { MajorIncidentsController } from "./major-incidents.controller";
import { MajorIncidentsService } from "./major-incidents.service";

@Module({
  controllers: [MajorIncidentsController],
  providers: [MajorIncidentsService, StorageService],
  exports: [MajorIncidentsService],
})
export class MajorIncidentsModule {}
