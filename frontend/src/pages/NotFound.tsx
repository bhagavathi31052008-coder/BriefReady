import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-semibold">404</h1>
        <Link to="/" className="text-neutral-600 underline mt-2 inline-block">Go home</Link>
      </div>
    </main>
  );
}
