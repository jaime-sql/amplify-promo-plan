from pathlib import Path

def sync_docs():
    root = Path(__file__).resolve().parent
    text = (root / 'docs/evaluation.md').read_text()
    text = text.replace('](../data/', '](../evals/data/')
    for name in ('cost-estimate.md', 'labeling-guidelines.md'):
        text = text.replace('](' + name + ')', '](../evals/docs/' + name + ')')
    dest = root.parent / 'docs/evaluation.md'
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text)

if __name__ == '__main__':
    sync_docs()
