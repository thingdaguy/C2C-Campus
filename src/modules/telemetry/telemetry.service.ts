import { PrismaTelemetryRepository } from './telemetry.repository';
import type { TelemetryRepository } from './telemetry.schema';

export class TelemetryService {
  constructor(private readonly repo: TelemetryRepository) {}

  getDashboardSummary() {
    return this.repo.getDashboardSummary();
  }
}

export const telemetryService = new TelemetryService(
  new PrismaTelemetryRepository(),
);
