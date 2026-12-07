export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[#070506] text-zinc-300 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 rounded-full border-2 border-red-500/30 border-t-red-500 animate-spin" />
        <span className="text-xs text-zinc-400">กำลังโหลด Nexty Hub...</span>
      </div>
    </div>
  );
}
