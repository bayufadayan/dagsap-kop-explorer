import { Container, Card } from "react-bootstrap";

export default function PlaceHolderPage() {
  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <Card style={{ width: "18rem" }}>
        <Card.Body>
          <Card.Title>Placeholder Halaman</Card.Title>
          <Card.Text>Untuk mencoba desain halaman baru dan mencoba komponen komponen lain</Card.Text>
        </Card.Body>
      </Card>
    </Container>
  );
}
