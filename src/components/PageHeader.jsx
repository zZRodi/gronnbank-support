import './style/PageHeader.css';

export default function PageHeader({ children }) {
  return (
    <header className="sidehode">
      <h1>GrønnBank brukerstøtte</h1>
      {children}
    </header>
  );
}
