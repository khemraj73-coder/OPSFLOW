import { Module } from '@nestjs/common';
import { TenantDirectoryService } from './tenant-directory.service';

@Module({
  providers: [TenantDirectoryService],
  exports: [TenantDirectoryService],
})
export class TenantModule {}
