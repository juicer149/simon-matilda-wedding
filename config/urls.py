from django.conf import settings
from django.urls import include, path

from website import views

urlpatterns = [
    path('', include('website.urls')),
    path('', include('protection.urls')),
    path('', include('rsvp.urls')),
    path('vardar/', include('hosts.urls')),
]
if settings.DESIGN_PREVIEW:
    urlpatterns.append(path('forhandsvisning/', views.preview, name='preview'))
