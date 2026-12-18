function DailyItem({ daily, checked, onToggle }) {
  return (
    <li className={checked ? 'daily done' : 'daily'}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(daily.id)}
        aria-label={`Mark ${daily.name} as done`}
      />
      <a href={daily.url} target="_blank" rel="noreferrer">
        {daily.name}
      </a>
    </li>
  );
}

export default DailyItem;
