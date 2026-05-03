import { notFound } from "next/navigation";
import Page from "../page";
import { getViewFromSlug } from "../../lib/viewRoutes";

type ViewRoutePageProps = {
  params: Promise<{
    view: string;
  }>;
};

export default async function ViewRoutePage(props: ViewRoutePageProps) {
  const { view } = await props.params;

  if (!getViewFromSlug(view)) {
    notFound();
  }

  return <Page />;
}
