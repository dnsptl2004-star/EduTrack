import { Link } from 'react-router-dom';
import Button from '../components/Button';

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <h1 className="text-6xl font-bold text-red-600">403</h1>
      <h2 className="mt-2 text-xl font-semibold text-slate-900">Unauthorized Access</h2>
      <p className="mt-1 text-sm text-slate-500">You do not have permission to view this portal page.</p>
      <Link to="/" className="mt-6">
        <Button>Back to My Portal</Button>
      </Link>
    </div>
  );
}
