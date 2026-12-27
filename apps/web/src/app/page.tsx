export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
      <div className="max-w-md w-full rounded-lg border border-slate-200 bg-white p-8 shadow-sm text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Mini Morning Brief
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Stage 1 initial setup is complete. Frontend is running with Next.js,
          TypeScript, and Tailwind CSS.
        </p>
      </div>
    </main>
  );
}
