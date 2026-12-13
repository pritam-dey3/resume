interface SectionHeaderProps {
  eyebrow: string;
  title: string;
}

const SectionHeader = ({ eyebrow, title }: SectionHeaderProps) => (
  <header className="space-y-3">
    <p className="section-eyebrow">{eyebrow}</p>
    <h2 className="section-title">{title}</h2>
  </header>
);

export default SectionHeader;