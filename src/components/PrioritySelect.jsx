export default function PrioritySelect({ priority, onChange, disabled }) { // Receive the selected priority, update callback, and disabled state.
  return ( // Return the dropdown markup.
    <label>{/* Associate the visible label with its nested field. */}
      Prioritet{/* Display the field's Norwegian label. */}
      <select // Open the priority dropdown.
        value={priority} // Keep the selected option in sync with the draft.
        onChange={(event) => onChange(event.target.value)} // Pass the option's value to the parent when it changes.
        disabled={disabled} // Disable the dropdown while saving.
      >{/* Finish the opening dropdown tag. */}
        <option>Lav</option>{/* Offer low priority. */}
        <option>Normal</option>{/* Offer normal priority. */}
        <option>Høy</option>{/* Offer high priority. */}
      </select>{/* Close the dropdown. */}
    </label> // Close the label.
  ); // End the JSX return expression.
} // End the component.
