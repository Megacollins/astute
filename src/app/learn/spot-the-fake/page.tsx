import { TopBar } from "@/components/top-bar";
import { SpotTheFake } from "./spot-the-fake";

export const metadata = { title: "Spot the Fake · Astute" };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
        <SpotTheFake />
      </main>
    </>
  );
}
