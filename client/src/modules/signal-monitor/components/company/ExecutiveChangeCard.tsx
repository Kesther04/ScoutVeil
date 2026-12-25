import type { ReactElement } from "react";
import { UserRoundCog } from "lucide-react";
import type { CompanyNews } from "../../types";
import NewsCard from "./NewsCard";

export default function ExecutiveChangeCard({ news }: { news: CompanyNews }): ReactElement {
  return <NewsCard news={news} icon={UserRoundCog} label="Leadership change" />;
}
