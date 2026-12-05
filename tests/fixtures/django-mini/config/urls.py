from django.urls import include, path
from . import views

urlpatterns = [
    path('', include('projects.urls')),
    path('accounts/signup/', views.signup, name='signup'),
]
