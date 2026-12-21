from django.conf import settings
from django.urls import include, path

from website import views

urlpatterns = [
    path('', include('website.urls')),
    path('sprak/', include('django.conf.urls.i18n')),
]
if settings.DESIGN_PREVIEW:
    urlpatterns.append(path('forhandsvisning/', views.preview, name='preview'))
