import { TopBar } from "@/components/top-bar";
import { UnderTheHood } from "./under-the-hood";

export const metadata = { title: "Under the hood · Astute" };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
        <UnderTheHood />
      </main>
    </>
  );
}
