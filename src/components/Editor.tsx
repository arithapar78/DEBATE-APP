import { useEffect } from 'react'
import { EditorContent, useEditor, type Editor as TipTap } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { Bold, Italic, Underline, Highlighter, List, ListOrdered, Undo2, Redo2 } from 'lucide-react'
import { clean } from '../lib/cards'

export default function Editor({ value, onChange, onReady, label = 'Document' }: { value: string; onChange: (h: string) => void; onReady?: (e: TipTap) => void; label?: string }) {
  const editor = useEditor({
    extensions: [StarterKit, Highlight], content: clean(value),
    editorProps: { attributes: { 'aria-label': label, role: 'textbox' } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })
  useEffect(() => { if (editor) onReady?.(editor) }, [editor])
  if (!editor) return null
  const b = (title: string, icon: React.ReactNode, run: () => void, on = false) => <button type="button" title={title} aria-label={title} className={on ? 'on' : 'ghost'} onClick={run}>{icon}</button>
  const c = () => editor.chain().focus()
  return (
    <div className="editor">
      <div className="toolbar">
        {([1, 2, 3, 4] as const).map(l => <span key={l}>{b(['Main heading', 'Contention', 'Subpoint', 'Card tag'][l - 1], `H${l}`, () => c().toggleHeading({ level: l }).run(), editor.isActive('heading', { level: l }))}</span>)}
        {b('Bold (Ctrl+B)', <Bold size={14} />, () => c().toggleBold().run(), editor.isActive('bold'))}
        {b('Italic (Ctrl+I)', <Italic size={14} />, () => c().toggleItalic().run(), editor.isActive('italic'))}
        {b('Underline (Ctrl+U)', <Underline size={14} />, () => c().toggleUnderline().run(), editor.isActive('underline'))}
        {b('Highlight', <Highlighter size={14} />, () => c().toggleHighlight().run(), editor.isActive('highlight'))}
        {b('Bullet list', <List size={14} />, () => c().toggleBulletList().run(), editor.isActive('bulletList'))}
        {b('Numbered list', <ListOrdered size={14} />, () => c().toggleOrderedList().run(), editor.isActive('orderedList'))}
        {b('Undo', <Undo2 size={14} />, () => c().undo().run())}
        {b('Redo', <Redo2 size={14} />, () => c().redo().run())}
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
