import NewListingScreen from '@/components/screens/NewListingScreen';
import { listingService } from '@/modules/listings/listing.service';
export default async function Page() {
  const points = await listingService.getMeetingPoints();
  return <NewListingScreen points={points.filter((p) => p.isActive)} />;
}
