// Prüfungsbogen auf der Startseite: zeigt Gästen, was am Ende herauskommt.
const EXAMPLE_CHOICES = [
  'Er beschleunigt jede Schreiboperation.',
  'Er verkürzt die Suche nach einzelnen Werten.',
  'Er ersetzt den Primärschlüssel.',
];
const EXAMPLE_CORRECT_INDEX = 1;

export function ExampleSheet() {
  return (
    <figure className="home-sheet" aria-label="Beispiel für eine generierte Prüfungsfrage">
      <div className="home-sheet-head">
        <span>Datenbanksysteme</span>
        <span>Frage 3 von 10</span>
      </div>
      <p className="home-sheet-question">Welchen Vorteil hat ein Index auf einer Tabellenspalte?</p>
      <ol className="home-sheet-choices">
        {EXAMPLE_CHOICES.map((choice, index) => (
          <li key={choice}>
            <span className="home-sheet-letter">{String.fromCharCode(65 + index)})</span>
            <span>
              {index === EXAMPLE_CORRECT_INDEX ? <mark className="marker">{choice}</mark> : choice}
            </span>
          </li>
        ))}
      </ol>
      <p className="home-sheet-source">
        <strong>Beleg aus dem Skript</strong>
        Über den Index findet die Datenbank{' '}
        <mark className="marker">einzelne Werte, ohne die ganze Tabelle zu lesen</mark>.
      </p>
    </figure>
  );
}
