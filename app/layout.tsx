import type { Metadata } from "next";
import "./globals.css";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined);
export const metadata: Metadata = {
 ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
 title: "VidyaGhar Pokhara | Home Tuition & Tutors",
 description: "VidyaGhar connects families and tutors in Pokhara. Explore tuition opportunities and inquire about home tuition.",
 icons: { icon: "/logo.jpeg" },
 openGraph: {title:"VidyaGhar Pokhara", description:"Better learning starts at home. Connect with VidyaGhar for tuition opportunities in Pokhara.",type:"website",...(siteUrl ? {images:["/hero.webp"]} : {})}
};
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en"><body>{children}</body></html>;
}
