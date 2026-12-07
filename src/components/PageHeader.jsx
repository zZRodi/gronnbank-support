import './style/PageHeader.css'; // Load the header styles.

export default function PageHeader({ children }) { // Receive the content nested inside PageHeader.
  return ( // Return the site's heading and its optional menu.
    <header className="page-header">{/* Open the page header. */}
      <h1>GrønnBank brukerstøtte</h1>{/* Display the application name. */}
      {children}{/* Render the content App passed into the header. */}
    </header> // Close the page header.
  ); // End the JSX return expression.
} // End the header component.
