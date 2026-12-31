# Fixtures und Fakes

Wie die Tests gestartet werden und welche Regeln gelten, steht in [`docs/testing.md`](../../docs/testing.md).

## Fixtures

Sie stehen in allen Tests zur Verfügung und legen nur dann Daten an, wenn ein Test sie anfordert.

| Fixture | Beschreibung |
|---|---|
| `db_session` | Datenbank-Session, wird nach dem Test zurückgerollt |
| `db_session_factory` | Erzeugt Sessions für Hintergrundjobs, siehe unten |
| `job_lock_engine` | Echte Job-Sperren in PostgreSQL. Ohne sie sind Sperren in Tests abgeschaltet. |
| `client` | HTTP-Client, dessen Endpunkte `db_session` verwenden |
| `smoke_client` | HTTP-Client ohne Datenbank |
| `test_user`, `test_password` | Gespeicherter Benutzer und sein Passwort |
| `user_factory(**overrides)` | Weitere Benutzer |
| `auth_headers(user)` | Header mit Token für einen Benutzer |
| `two_users` | Zwei angemeldete Benutzer als Dictionary mit `user`, `token` und `headers` |
| `two_users_dataset` | Zwei Benutzer mit LVs und Fragen, für Tests der Zugriffsrechte |
| `request_data` | Gültige Angaben für einen Auftrag, ohne Datenbank |
| `test_generation_request` | Gespeicherter Auftrag von `test_user` |
| `finalized_archive_factory(owner, topic=None, question_count=1)` | Gespeicherte Sammlung, liefert `request_id` und `question_ids` |
| `job_factory(owner, status="pending", job_type="questions")` | Gespeicherter Job, ohne ihn zu starten |
| `question_prompt_templates` | Kurze deutsche Vorlagen für `SKELETON`, `CONTENT` und `IMPROVE` |
| `tmp_path` | Temporärer Ordner, wird sofort nach dem Test gelöscht |

```python
def test_foreign_archive_is_forbidden(client, two_users, finalized_archive_factory):
    owner, other = two_users
    archive = finalized_archive_factory(owner["user"])

    response = client.get(
        f'/api/archive/{archive["request_id"]}/questions', headers=other["headers"],
    )

    assert response.status_code == 403
```

### Hintergrundjobs

Jobs öffnen eine eigene Session. In Tests bekommen sie dafür `db_session_factory`. Beide Sessions teilen sich eine Verbindung und dürfen nur nacheinander arbeiten:

```python
job_id = job.id
db_session.commit()
db_session.close()

await run_questions_job(job_id, request_data, user_id, session_factory=db_session_factory)

# db_session liest danach wieder aus der Datenbank
```

Hat die andere Session noch eine offene Transaktion, lehnt die Factory eine neue ab.

## Fakes

| Klasse in `fakes/` | Ersetzt |
|---|---|
| `FakeLLMProvider` | KI-Anbieter |
| `FakeStageRunner` | `run_stage`, also eine Stufe samt Vorlage und Datenbank |
| `FakeEmailSender` | Versand von E-Mails |
| `ProgressRecorder` | Callback `on_progress` |
| `FakeSessionFactory` | Session eines Jobs in Unit-Tests |
| `fake_generation_persistence.py` | Speichern der Entwürfe in Unit-Tests |

`FakeLLMProvider` und `FakeStageRunner` liefern vorbereitete Antworten der Reihe nach. Sind sie aufgebraucht, schlägt der Test fehl:

```python
async def test_skeleton_retries_after_invalid_json():
    runner = FakeStageRunner([
        "ungültiges JSON",
        '[{"type": "SHORT_ANSWER", "difficulty": "easy"}]',
    ])

    result = await generate_valid_skeleton(
        db=None,
        request_id=uuid4(),
        language="de",
        base_context={"topic": "Datenbanken"},
        expected_count=1,
        stage_runner=runner,
    )

    assert len(result) == 1
    assert runner.calls[1].context["attempt"] == 1
```

Eine Exception in der Liste wird beim jeweiligen Aufruf ausgelöst.

## Testdaten

- [Unterlagen für das Fact-Checking](fixtures/fact_check/README.md)
- [Test-Sets für die Evaluierung](fixtures/evaluation/README.md)
