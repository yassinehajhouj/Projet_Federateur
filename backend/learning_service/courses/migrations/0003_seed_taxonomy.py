from django.db import migrations

DOMAINS = [("DATA", "Data Science & Data Engineering", "Data"), ("NETWORK", "Réseaux & Administration Système", "Réseaux"),
           ("DEV", "Développement Informatique", "Développement"), ("SECURITY", "Cybersécurité", "Cybersécurité")]
LEVELS = [("BEGINNER", "Débutant", 0), ("INTERMEDIATE", "Intermédiaire", 1), ("ADVANCED", "Avancé", 2)]


def seed(apps, schema_editor):
    Domain, Level = apps.get_model("courses", "DomainRef"), apps.get_model("courses", "LevelRef")
    for c, l, s in DOMAINS:
        Domain.objects.get_or_create(code=c, defaults={"label": l, "short_label": s})
    for c, l, r in LEVELS:
        Level.objects.get_or_create(code=c, defaults={"label": l, "rank": r})


class Migration(migrations.Migration):
    dependencies = [("courses", "0002_taxonomy_reports")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
