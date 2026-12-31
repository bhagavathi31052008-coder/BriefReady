import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C] flex items-center justify-center px-6">
      <div className="text-center space-y-4">
        <h1 className="font-heading text-6xl font-medium">404</h1>
        <p className="text-[#6B665C]">The page you are looking for does not exist.</p>
        <Link to="/" className="inline-block text-[#7A8B6F] underline underline-offset-4 hover:text-[#5F6F57]">
          Go home
        </Link>
      </div>
    </main>
  );
}