-- Two bank-transfer methods the platform supports. They are added here so an
-- admin can switch them on from the payment-methods page; a method with no
-- account number stays inactive and is never offered to a student.
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'QNB';
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'BANQUE_MISR';
