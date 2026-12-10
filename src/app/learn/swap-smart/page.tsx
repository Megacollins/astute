import { TopBar } from "@/components/top-bar";
import { SwapSmart } from "./swap-smart";

export const metadata = { title: "Swap Smart · Astute" };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
        <SwapSmart />
      </main>
    </>
  );
}
