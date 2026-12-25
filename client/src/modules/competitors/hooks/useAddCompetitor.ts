import { useOutletContext } from "react-router-dom";

/** What the app shell offers the page inside it. */
export type ShellContext = { openAddCompetitor: () => void };

/** Opens the shell's "Add a competitor" dialog. */
export const useAddCompetitor = () => useOutletContext<ShellContext>().openAddCompetitor;
