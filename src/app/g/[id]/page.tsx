import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { GiftReveal } from "@/features/gifts/open-gift/gift-reveal";
import type { Gift } from "@/shared/game/gifts";
import { supabase } from "@/shared/supabase";

// The same for every gift, so chat previews never spoil the surprise.
export const metadata: Metadata = {
  title: "Someone sent you a bouquet",
  description: "Open it to see what is inside.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GiftPage({ params }: PageProps<"/g/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await supabase.rpc("gift_by_link", { gift_id: id });
  if (error) throw new Error("Could not load the gift", { cause: error });
  if (!data) notFound();
  return (
    <main className="grid min-h-dvh place-items-center p-3">
      <div className="panel grid w-full max-w-md justify-items-center gap-8 p-6">
        <h1 className="micro-label">Petalbits</h1>
        <GiftReveal gift={data as Gift} />
        <Link href="/" className="text-sm underline">Grow your own flowers</Link>
      </div>
    </main>
  );
}
