import './style/PageHeader.css';

// Viser overskriften og innholdet App sender gjennom children, for eksempel filtermenyen.
export default function PageHeader({ children }) {
  return (
    <header className="page-header">
      <h1>GrønnBank brukerstøtte</h1>
      {children}
    </header>
  );
}
