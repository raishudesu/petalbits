import { GameLoader } from "./game-loader";

export default function HomePage() {
  return (
    <main className="relative">
      <h1 className="sr-only">Petalbits</h1>
      <GameLoader />
    </main>
  );
}
