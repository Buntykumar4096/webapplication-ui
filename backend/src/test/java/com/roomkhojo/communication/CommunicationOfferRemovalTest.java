package com.roomkhojo.communication;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.communication.controller.CommunicationController;
import com.roomkhojo.communication.service.CommunicationService;
import com.roomkhojo.communication.service.WebPushService;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CommunicationOfferRemovalTest {
 @Test void outdatedClientsCannotCreateStructuredRentOffers() {
   var service=mock(CommunicationService.class);
   var controller=new CommunicationController(service,mock(WebPushService.class));
   var request=new CommunicationController.Offer("CREATE",null,null,250000L,LocalDate.now().plusDays(1),12,"",java.util.UUID.randomUUID().toString());
   var failure=assertThrows(ResponseStatusException.class,()->controller.offer(null,1L,request));
   assertEquals(HttpStatus.GONE,failure.getStatusCode());
   verifyNoInteractions(service);
 }
}
