import { redirect } from "next/navigation";

// Old bookmarks and cached menu links should open the in-app password modal.
export default function LegacyAccountRoute() {
  redirect("/?account=password");
}
