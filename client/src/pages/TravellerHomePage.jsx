import { useAuth } from '../auth/useAuth.js';
import Card from '../components/ui/Card.jsx';

export default function TravellerHomePage() {
  const { user } = useAuth();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Namaste, {user?.name}</h1>
      <Card className="mt-6">
        <h2 className="text-xl font-semibold">Your trips</h2>
        <p className="mt-2 text-muted">
          You have no bookings yet. Festival experiences are coming soon.
        </p>
      </Card>
    </main>
  );
}
