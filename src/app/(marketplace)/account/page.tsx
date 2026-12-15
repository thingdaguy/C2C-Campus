import AccountScreen from '@/components/screens/AccountScreen';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return (
    <AccountScreen
      tab={
        ['profile', 'listings', 'orders'].includes(tab ?? '') ? tab : 'profile'
      }
    />
  );
}
