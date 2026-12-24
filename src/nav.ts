import { LayoutDashboard, FileText, Library, Scissors, Shield, Wand2, Columns3, Timer, Trophy, UserSearch, Calculator, GitFork, Mic, ClipboardCheck, FileSearch, GraduationCap, Gamepad2, Globe, Settings, Lightbulb, HelpCircle } from 'lucide-react'
export const NAV = [
  { group: 'Workspace', items: [['/', 'Dashboard', LayoutDashboard], ['/cases', 'Cases', FileText], ['/library', 'Evidence Library', Library]] },
  { group: 'Preparation', items: [['/wiki', 'openCaselist', Globe], ['/cutter', 'Card Cutter', Scissors], ['/blocks', 'Block Builder', Shield], ['/rhetoric', 'Rhetoric Assistant', Wand2]] },
  { group: 'Competition', items: [['/flow', 'Live Flow', Columns3], ['/timer', 'Debate Timer', Timer], ['/tournaments', 'Tournament Scout', Trophy], ['/lookup', 'Debater Lookup', UserSearch], ['/breaks', 'Break Calculator', Calculator], ['/bracket', 'Bracket Predictor', GitFork]] },
  { group: 'Training', items: [['/drills', 'Speech Drills', Mic], ['/speech-review', 'Speech Review', ClipboardCheck], ['/case-review', 'Case Review', FileSearch], ['/learn', 'Learning Center', GraduationCap], ['/games', 'Debate Games', Gamepad2]] },
  { group: 'Account', items: [['/settings', 'Settings', Settings], ['/ideas', 'Ideas & Bugs', Lightbulb], ['/help', 'Help Center', HelpCircle]] },
] as const
