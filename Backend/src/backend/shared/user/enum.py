from enum import Enum

class UserRole(str, Enum):
    ADMIN = "admin"
    CITIZEN = "citizen"
    SERVICE_OFFICER = "service_officer"