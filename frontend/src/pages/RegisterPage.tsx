import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    try {
      await register(username, password);
      navigate("/dashboard");
    } catch (e: any) {
      setError(e.message || "Registration failed.");
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F5F0] text-[#1C1C1C] flex items-center justify-center px-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Create account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <p className="text-sm text-[#A2544A]">{error}</p>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-sm text-[#6B665C]">
              Username
              <input className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={50} />
            </label>
            <label className="block text-sm text-[#6B665C]">
              Password
              <input className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} />
            </label>
            <label className="block text-sm text-[#6B665C]">
              Confirm password
              <input className="mt-1 w-full rounded-md border border-[#E3DFD6] bg-white px-3 py-2 text-sm text-[#1C1C1C]" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </label>
            <Button type="submit" className="w-full">Create account</Button>
            <p className="text-xs text-[#6B665C] text-center">
              Already have an account? <a href="/login" className="text-[#7A8B6F] underline">Sign in</a>
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}