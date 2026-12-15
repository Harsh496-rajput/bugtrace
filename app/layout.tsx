import './globals.css';
import type {ReactNode} from 'react';
export const metadata={title:'BugTrace — Application monitoring',description:'Detect, debug and resolve application errors.'};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}
