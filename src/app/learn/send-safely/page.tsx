import { TopBar } from "@/components/top-bar";
import { SendSafely } from "./send-safely";

export const metadata = { title: "Send Safely · Astute" };

export default function Page() {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24">
        <SendSafely />
      </main>
    </>
  );
}
