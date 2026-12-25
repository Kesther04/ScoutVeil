import type { ReactElement } from "react";
import { Banknote } from "lucide-react";
import type { CompanyNews } from "../../types";
import NewsCard from "./NewsCard";

export default function FundingUpdateCard({ news }: { news: CompanyNews }): ReactElement {
  return <NewsCard news={news} icon={Banknote} label="Funding or deal" />;
}
