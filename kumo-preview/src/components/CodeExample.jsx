import { useId, useState } from 'react'
import { CheckIcon, CopySimpleIcon } from '@phosphor-icons/react'
import { Button } from '@cloudflare/kumo/components/button'
import { Tabs } from '@cloudflare/kumo/components/tabs'

export default function CodeExample({ examples }) {
  const id = useId()
  const [language, setLanguage] = useState(examples[0].value)
  const [status, setStatus] = useState('idle')
  const selected = examples.find((example) => example.value === language)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(selected.code)
      setStatus('copied')
      setTimeout(() => setStatus('idle'), 2000)
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="code-example">
      <div className="code-toolbar">
        {examples.length === 1 ? <span className="code-lang">{examples[0].label}</span> : <Tabs
          tabs={examples}
          value={language}
          onValueChange={(value) => {
            setLanguage(value)
            setStatus('idle')
          }}
          variant="segmented"
          size="sm"
          labels={{ scrollStart: '查看前面的标签', scrollEnd: '查看后面的标签' }}
        />}
        <Button
          variant="ghost"
          size="sm"
          icon={status === 'copied' ? CheckIcon : CopySimpleIcon}
          onClick={copyCode}
          aria-describedby={id}
        >
          {status === 'copied' ? '已复制' : '复制'}
        </Button>
      </div>
      <div className="code-source" role="region" aria-label={selected.label} dangerouslySetInnerHTML={{ __html: selected.html }} />
      <span id={id} className="sr-only" role="status">
        {status === 'copied' && '代码已复制'}
        {status === 'error' && '复制失败，可选中代码手动复制'}
      </span>
    </div>
  )
}
