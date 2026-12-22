from django.db import migrations, models


class Migration(migrations.Migration):
    """Card is called Invitation. The rows are kept."""

    dependencies = [
        ('hosts', '0001_initial'),
    ]

    operations = [
        migrations.RemoveConstraint(model_name='dismissed', name='hosts_dismissed_once'),
        migrations.RenameModel(old_name='Card', new_name='Invitation'),
        migrations.RenameField(model_name='match', old_name='card', new_name='invitation'),
        migrations.RenameField(model_name='dismissed', old_name='card', new_name='invitation'),
        migrations.AddConstraint(
            model_name='dismissed',
            constraint=models.UniqueConstraint(fields=('invitation', 'submission'), name='hosts_dismissed_once'),
        ),
    ]
