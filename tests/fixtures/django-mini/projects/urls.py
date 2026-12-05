from django.urls import path
from . import views

app_name = 'projects'
urlpatterns = [
    path('projects/', views.project_list, name='list'),
    path('projects/new/', views.project_create, name='create'),
]
