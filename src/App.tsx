import { useState } from "react";
import { Header } from "./components/Header";

export default function App() {
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"OFF" | "ALL" | "ONE">("ALL");

  const cycleRepeat = () => {
    setRepeatMode((prev) =>
      prev === "OFF" ? "ALL" : prev === "ALL" ? "ONE" : "OFF"
    );
  };

  return (
    <div className="min-h-screen bg-[#070410] text-white flex flex-col">
      <Header
        isOnline={true}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onToggleShuffle={() => setShuffle(!shuffle)}
        onCycleRepeat={cycleRepeat}
      />
    </div>
  );
}