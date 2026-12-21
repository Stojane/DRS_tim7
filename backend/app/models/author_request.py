from datetime import datetime

from ..extensions import db


class AuthorRequestStatus:
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class AuthorRequest(db.Model):
    __tablename__ = "author_requests"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    status = db.Column(
        db.String(20),
        nullable=False,
        default=AuthorRequestStatus.PENDING,
    )

    reason = db.Column(db.Text, nullable=True)

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow,
    )

    decided_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "status": self.status,
            "reason": self.reason,
            "created_at": self.created_at.isoformat(),
            "decided_at": (
                self.decided_at.isoformat()
                if self.decided_at else None
            ),
        }