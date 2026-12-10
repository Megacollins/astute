import { TopBar } from "@/components/top-bar";
import { Graduate } from "./graduate";

export const metadata = { title: "Graduation · Astute" };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
        <Graduate />
      </main>
    </>
  );
}
